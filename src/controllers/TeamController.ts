import { Request, Response } from "express"
import User from "../models/User"
import Project from "../models/Project"

export class TeamMemberController {
    static findMemberByEmail = async (req: Request, res: Response) => {
        const { email } = req.body

        // Find user
        const user = await User.findOne({email}).select('_id name email')
        if(!user) {
            const error = new Error("User doesn't exists")
            return res.status(404).json({error: error.message})
        }
        res.json(user)
    }

    static getProjectTeam = async (req: Request, res: Response) => {
        const project = await (await Project.findById(req.project._id)).populate({
            path: 'team',
            select: '_id email name'
        })
        res.json(project.team)
    }

    static addMemberById = async (req: Request, res: Response) => {
        const { id } = req.body
        const user = await User.findById(id).select('_id')
        if(!user) {
            const error = new Error("User doesn't exists")
            return res.status(404).json({error: error.message})
        }

        if(req.project.team.some(userTeam => userTeam.toString() === user._id.toString())) {
            const error = new Error("User already exists in this project")
            return res.status(409).json({error: error.message})
        }

        if(req.project.manager.toString() === user._id.toString()){
            const error = new Error("You're the project manager")
            return res.status(409).json({error: error.message})
        }

        req.project.team.push(user._id)
        await req.project.save()
        res.send('User Added Successfully')
    }

    static removeMemberById = async (req: Request, res: Response) => {
        const { userId } = req.params
    
        if(!req.project.team.some(userTeam => userTeam.toString() === userId)) {
        const error = new Error("User doesn't exists in this project")
            return res.status(404).json({error: error.message})
        }

        req.project.team = req.project.team.filter( teamMember => teamMember.toString() !== userId)
        await req.project.save()

        res.send('User deleted from project')
    }
}