import type {Request, Response} from 'express'
import Task from '../models/Task'

export class TaskController {
    static createTask = async (req: Request, res: Response) => {
        try {
            const task = new Task(req.body)
            task.project = req.project._id
            req.project.tasks.push(task._id) // Añadir tarea al arreglo de tareas del proyecto
            await Promise.allSettled([ // Un Await garantizando el guardado de los datos
                task.save(),
                req.project.save()
            ])
            res.send('Task Created Successfully')
        } catch (error) {
            console.log(error)
        }
    }

    static getProjectTasks = async (req: Request, res: Response) => {
        try {
            const tasks = await Task.find({project: req.project._id}).populate('project') // Nombre de la referencia asignada para traer información tipo JOIN
            res.json(tasks)
        } catch (error) {
            console.log(error)
        }
    }

    static getTaskById = async (req: Request, res: Response) => {
        try {
            const task = await Task.findById(req.task._id)
                            .populate({path: 'completedBy.user', select: '_id name email'})
                            .populate({path: 'notes', populate: {path: 'createdBy', select: '_id name email'}})
            res.json(task)
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static updateTask = async (req: Request, res: Response) => {
        try {
            req.task.name = req.body.name
            req.task.description = req.body.description
            await req.task.save()
            res.send('Task Updated Successfully')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static deleteTask = async (req: Request, res: Response) => {
        try {
            req.project.tasks = req.project.tasks.filter( task => task.toString() !== req.task._id.toString())
            await Promise.allSettled([
                req.task.deleteOne(),
                req.project.save()
            ])
            res.send('Task Deleted')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static updateStatus = async (req: Request, res: Response) => {
        try {
            const { status } = req.body
            req.task.status = status
            const data = {
                user: req.user._id,
                status: status
            }
            req.task.completedBy.push(data)
            await req.task.save()
            res.json('Status Updated')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }
}